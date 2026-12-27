import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/health/route";

afterEach(() => vi.unstubAllEnvs());

describe("GET /api/health", () => {
  it("reports that AI is off without a key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const response = GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok", aiEnabled: false });
  });

  it("reports that AI is on without exposing the key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "secret-test-key");
    const body = await GET().text();
    expect(JSON.parse(body)).toEqual({ status: "ok", aiEnabled: true });
    expect(body).not.toContain("secret-test-key");
  });
});
