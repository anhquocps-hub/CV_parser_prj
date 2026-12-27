import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as exportPdf } from "@/app/api/export/route";
import { POST as parse } from "@/app/api/parse/route";
import { line } from "../helpers";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function request(body: unknown, ip?: string) {
  return new Request("http://localhost/api", {
    method: "POST",
    headers: ip ? { "x-forwarded-for": ip } : {},
    body: JSON.stringify(body),
  });
}

describe("request limits", () => {
  it.each([
    ["parse", parse],
    ["export", exportPdf],
  ])("allows ten calls a minute to %s", async (_, handler) => {
    const call = async (ip: string) => (await handler(request({}, ip))).status;
    for (let i = 0; i < 10; i++) expect(await call("203.0.113.1")).toBe(400);

    const blocked = await handler(request({}, "203.0.113.1"));
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect((await blocked.json()).error.code).toBe("too-many-requests");

    expect(await call("203.0.113.2")).toBe(400);
  });

  it("does not send a very long text to the AI", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("GEMINI_API_KEY", "test-key");

    const lines = Array.from({ length: 11 }, () => line("a".repeat(3000)));
    const response = await parse(request({ lines, useAi: true }));
    expect(response.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
