import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/parse/route";
import { readExpectedCv, SAMPLE_NAMES } from "../fixtures/cv";
import { geminiResponse, readSampleLines } from "../helpers";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => vi.stubGlobal("fetch", fetchMock));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/parse", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

describe("POST /api/parse", () => {
  it.each(SAMPLE_NAMES)("turns the %s PDF into a CV", async (name) => {
    const response = await post({
      lines: await readSampleLines(name),
      useAi: false,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      cv: readExpectedCv(name),
      source: "rules",
      aiFailed: false,
      needsReview: [],
    });
  });

  it("does not use the AI when the user turned it off", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    fetchMock.mockResolvedValue(geminiResponse(readExpectedCv("english")));
    const lines = await readSampleLines("english");

    await post({ lines, useAi: false });
    expect(fetchMock).not.toHaveBeenCalled();

    const response = await post({ lines, useAi: true });
    expect(await response.json()).toMatchObject({ source: "ai" });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("uses the rules when no key is set", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const lines = await readSampleLines("english");
    const response = await post({ lines, useAi: true });
    expect(await response.json()).toMatchObject({ source: "rules" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([["not json"], [{}], [{ lines: [], useAi: false }]])(
    "rejects the body %j",
    async (body) => {
      const response = await post(body);
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe("invalid-request");
    },
  );
});
