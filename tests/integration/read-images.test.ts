import { afterEach, beforeEach, expect, describe, it, vi } from "vitest";
import { POST } from "@/app/api/read-images/route";
import { geminiResponse } from "../helpers";

const IMAGE = "aW1hZ2U=";
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("GEMINI_API_KEY", "test-key");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/read-images", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );
}

describe("POST /api/read-images", () => {
  it("returns the lines of each page", async () => {
    fetchMock.mockResolvedValue(
      geminiResponse({
        pages: [{ lines: ["UI Engineer\t04/2024 – 12/2025", "• Built it", " "] }],
      }),
    );
    const response = await post({ images: [IMAGE] });
    expect(response.status).toBe(200);
    const { pages } = await response.json();
    expect(pages).toHaveLength(1);
    expect(pages[0]).toMatchObject([
      { cells: [{ text: "UI Engineer" }, { text: "04/2024 – 12/2025" }] },
      { cells: [{ text: "Built it" }], bullet: true },
    ]);

    const request = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(request.input[1]).toEqual({
      type: "image",
      data: IMAGE,
      mime_type: "image/jpeg",
    });
  });

  it.each([
    ["Gemini fails", () => new Response("", { status: 400 })],
    ["a page is missing", () => geminiResponse({ pages: [] })],
  ])("reports an error when %s", async (_, answer) => {
    fetchMock.mockResolvedValue(answer());
    expect((await post({ images: [IMAGE] })).status).toBe(502);
  });

  it("reports an error when no key is set", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    expect((await post({ images: [IMAGE] })).status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["no images", { images: [] }],
    ["too many images", { images: Array(5).fill(IMAGE) }],
    ["text that is not base64", { images: ["<svg>"] }],
  ])("rejects %s", async (_, body) => {
    expect((await post(body)).status).toBe(400);
  });

  it("rejects images that are too large", async () => {
    const response = await post({ images: ["a".repeat(4_000_001)] });
    expect(response.status).toBe(413);
  });
});
