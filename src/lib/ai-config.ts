export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export interface AiConfig {
  apiKey: string;
  model: string;
}

/** Returns null when no key is set, so callers can use the rule-based parser. */
export function getAiConfig(
  env: Record<string, string | undefined> = process.env,
): AiConfig | null {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  return { apiKey, model: env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL };
}
