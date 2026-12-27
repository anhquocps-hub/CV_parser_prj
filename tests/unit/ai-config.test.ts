import { describe, expect, it } from "vitest";
import { DEFAULT_GEMINI_MODEL, getAiConfig } from "@/lib/ai-config";

describe("getAiConfig", () => {
  it.each([undefined, "", "   "])("returns null when the key is %j", (key) => {
    expect(getAiConfig({ GEMINI_API_KEY: key })).toBeNull();
  });

  it("uses the default model when none is set", () => {
    expect(getAiConfig({ GEMINI_API_KEY: "test-key" })).toEqual({
      apiKey: "test-key",
      model: DEFAULT_GEMINI_MODEL,
    });
  });

  it("uses the configured model", () => {
    const config = getAiConfig({
      GEMINI_API_KEY: "test-key",
      GEMINI_MODEL: "other-model",
    });
    expect(config?.model).toBe("other-model");
  });
});
